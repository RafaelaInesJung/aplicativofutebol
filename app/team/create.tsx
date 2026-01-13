import { useState } from 'react';
import { StyleSheet, Text, View, TextInput, Pressable, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';

import { useTheme } from '../../context/ThemeContext';

export default function CreateTeamScreen() {
    const [name, setName] = useState('');
    const [maxPlayers, setMaxPlayers] = useState('20');
    const [loading, setLoading] = useState(false);
    const { theme, colors } = useTheme();

    const generateCode = () => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    };

    const handleCreate = async () => {
        if (!name) {
            Alert.alert('Nome obrigatório', 'Dê um nome ao seu time!');
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('Usuário não autenticado');

            const teamCode = generateCode();

            const { data: groupData, error: groupError } = await supabase
                .from('groups')
                .insert({
                    name: name,
                    code: teamCode,
                    owner_id: user.id,
                    max_players: parseInt(maxPlayers) || 20,
                })
                .select()
                .single();

            if (groupError) throw groupError;

            const { error: memberError } = await supabase
                .from('group_members')
                .insert({
                    group_id: groupData.id,
                    user_id: user.id,
                    role: 'owner'
                });

            if (memberError) throw memberError;


            router.replace(`/team/${groupData.id}`);

        } catch (error: any) {
            Alert.alert('Erro ao criar time', error.message);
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
                        <Text style={[styles.title, { color: colors.text }]}>NOVO TIME</Text>
                    </View>

                    <View style={styles.card}>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>NOME DO TIME</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Ex: Furacão FC"
                                placeholderTextColor="#999"
                                value={name}
                                onChangeText={setName}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>MÁXIMO DE JOGADORES</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="20"
                                placeholderTextColor="#999"
                                keyboardType="numeric"
                                value={maxPlayers}
                                onChangeText={setMaxPlayers}
                            />
                        </View>

                        <Pressable
                            style={styles.button}
                            onPress={handleCreate}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#000" />
                            ) : (
                                <Text style={styles.buttonText}>CRIAR TIME</Text>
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
    },
    inputGroup: {
        marginBottom: 24,
    },
    label: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        letterSpacing: 1,
    },
    input: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        color: '#fff',
        padding: 16,
        borderRadius: 12,
        fontSize: 18,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.3)',
    },
    button: {
        backgroundColor: Colors.brand.gold,
        padding: 18,
        borderRadius: 16,
        alignItems: 'center',
        marginTop: 16,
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
        letterSpacing: 0.5,
    },
});
