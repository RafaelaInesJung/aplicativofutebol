import { useState } from 'react';
import { StyleSheet, Text, View, TextInput, Pressable, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';

import { useTheme } from '../../context/ThemeContext';

export default function JoinTeamScreen() {
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const { theme, colors } = useTheme();

    const handleJoin = async () => {
        if (!code || code.length < 3) {
            Alert.alert('Código inválido', 'Digite o código do time corretamente.');
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('Usuário não autenticado');

            // 1. Find Group by Code
            const { data: groupData, error: groupError } = await supabase
                .from('groups')
                .select('id, name')
                .eq('code', code.trim().toUpperCase()) // Ensure uppercase comparison if codes are upper
                .single();

            if (groupError || !groupData) {
                Alert.alert('Time não encontrado', 'Verifique o código e tente novamente.');
                setLoading(false);
                return;
            }

            // 2. Check if already member
            const { data: existingMember } = await supabase
                .from('group_members')
                .select('id')
                .eq('group_id', groupData.id)
                .eq('user_id', user.id)
                .single();

            if (existingMember) {
                Alert.alert('Você já está neste time!', `Redirecionando para ${groupData.name}...`);
                router.replace(`/team/${groupData.id}`);
                return;
            }

            // 3. Join Group
            const { error: joinError } = await supabase
                .from('group_members')
                .insert({
                    group_id: groupData.id,
                    user_id: user.id,
                    role: 'member'
                });

            if (joinError) throw joinError;

            Alert.alert('Sucesso!', `Bem-vindo ao ${groupData.name}!`);
            router.replace(`/team/${groupData.id}`);

        } catch (error: any) {
            Alert.alert('Erro ao entrar', error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <ResponsiveContainer>
                <ScrollView contentContainerStyle={styles.content}>
                    <View style={styles.header}>
                        <Pressable onPress={() => router.back()} style={styles.backButton}>
                            <Text style={styles.backButtonText}>← Voltar</Text>
                        </Pressable>
                        <Text style={[styles.title, { color: colors.text }]}>ENTRAR NO TIME</Text>
                    </View>

                    <View style={styles.card}>
                        <Text style={styles.label}>DIGITE O CÓDIGO DO TIME</Text>

                        <TextInput
                            style={styles.input}
                            placeholder="ABC-123"
                            placeholderTextColor="#666"
                            value={code}
                            onChangeText={text => setCode(text.toUpperCase())}
                            maxLength={10}
                            autoCapitalize="characters"
                        />

                        <Text style={styles.hint}>Peça o código para o capitão do time.</Text>

                        <Pressable
                            style={styles.button}
                            onPress={handleJoin}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#000" />
                            ) : (
                                <Text style={styles.buttonText}>ENTRAR AGORA</Text>
                            )}
                        </Pressable>
                    </View>
                </ScrollView>
            </ResponsiveContainer>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: 24,
        paddingTop: 40,
        maxWidth: 600,
        width: '100%',
        alignSelf: 'center',
    },
    header: {
        marginBottom: 32,
    },
    backButton: {
        marginBottom: 16,
        backgroundColor: 'rgba(0,0,0,0.1)',
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    backButtonText: {
        color: '#888',
        fontSize: 14,
        fontWeight: 'bold',
    },
    title: {
        fontSize: 40,
        fontWeight: '900',
        letterSpacing: -1,
    },
    card: {
        backgroundColor: Colors.brand.purple,
        padding: 32,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 8,
        alignItems: 'center',
    },
    label: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 16,
        letterSpacing: 2,
    },
    input: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        color: '#fff',
        paddingHorizontal: 24,
        paddingVertical: 16,
        borderRadius: 16,
        fontSize: 32,
        fontWeight: '900',
        borderWidth: 2,
        borderColor: Colors.brand.gold,
        textAlign: 'center',
        letterSpacing: 4,
        width: '100%',
        marginBottom: 16,
    },
    hint: {
        color: '#ccc',
        fontSize: 14,
        textAlign: 'center',
        marginBottom: 32,
    },
    button: {
        backgroundColor: Colors.brand.gold,
        padding: 18,
        borderRadius: 16,
        alignItems: 'center',
        width: '100%',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 4,
    },
    buttonText: {
        fontWeight: '900',
        fontSize: 16,
        color: '#000',
        letterSpacing: 1,
    },
});
