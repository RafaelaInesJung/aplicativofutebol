import { useState } from 'react';
import { StyleSheet, Text, View, TextInput, Pressable, ActivityIndicator, Alert, ScrollView, Platform } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';
import { AppHeader } from '../../components/AppHeader';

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
            <View style={{ flex: 1 }}>
                <AppHeader
                    title="CRIAR TIME"
                    showBack={true}
                />
                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={Platform.OS === 'web'}>
                        <View style={styles.heroSection}>
                            <View style={styles.heroBadge}>
                                <Text style={styles.heroIcon}>🏆</Text>
                            </View>
                            <View>
                                <Text style={[styles.heroTitle, { color: colors.text }]}>Novo Time</Text>
                                <Text style={[styles.heroSubtitle, { color: colors.subText }]}>Lidere sua liga</Text>
                            </View>
                        </View>

                        <View style={styles.formCard}>
                            <View style={styles.inputStack}>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.inputLabel}>NOME DO TIME</Text>
                                    <View style={styles.inputWrapper}>
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder="Ex: Furacão FC"
                                            placeholderTextColor="rgba(255,255,255,0.2)"
                                            value={name}
                                            onChangeText={setName}
                                        />
                                    </View>
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.inputLabel}>MÁXIMO DE JOGADORES</Text>
                                    <View style={styles.inputWrapper}>
                                        <TextInput
                                            style={styles.textInput}
                                            placeholder="20"
                                            placeholderTextColor="rgba(255,255,255,0.2)"
                                            keyboardType="numeric"
                                            value={maxPlayers}
                                            onChangeText={setMaxPlayers}
                                        />
                                    </View>
                                </View>
                            </View>

                            <Pressable
                                style={[styles.mainButton, loading && styles.buttonDisabled]}
                                onPress={handleCreate}
                                disabled={loading}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#000" />
                                ) : (
                                    <Text style={styles.mainButtonText}>CRIAR TIME</Text>
                                )}
                            </Pressable>
                        </View>

                        <View style={styles.infoArea}>
                            <Text style={styles.infoText}>
                                Você será definido automaticamente como o dono do time.
                            </Text>
                        </View>
                    </ScrollView>
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: 24,
        paddingTop: 32,
        maxWidth: 600,
        width: '100%',
        alignSelf: 'center',
    },
    heroSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
        marginBottom: 32,
    },
    heroBadge: {
        width: 64,
        height: 64,
        borderRadius: 22,
        backgroundColor: Colors.brand.gold,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    heroIcon: {
        fontSize: 30,
    },
    heroTitle: {
        fontSize: 28,
        fontWeight: '900',
        letterSpacing: -0.5,
        marginBottom: 4,
    },
    heroSubtitle: {
        fontSize: 14,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1,
        opacity: 0.6,
    },
    formCard: {
        backgroundColor: Colors.brand.purple,
        borderRadius: 32,
        padding: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.15)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.4,
        shadowRadius: 20,
        elevation: 10,
    },
    inputStack: {
        gap: 20,
        marginBottom: 32,
    },
    inputGroup: {
        gap: 10,
    },
    inputLabel: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1,
    },
    inputWrapper: {
        backgroundColor: 'rgba(0,0,0,0.2)',
        borderRadius: 16,
        paddingHorizontal: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    textInput: {
        height: 56,
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    mainButton: {
        width: '100%',
        backgroundColor: Colors.brand.gold,
        height: 64,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    mainButtonText: {
        color: '#000',
        fontSize: 17,
        fontWeight: '900',
        letterSpacing: 1,
    },
    infoArea: {
        marginTop: 24,
        alignItems: 'center',
    },
    infoText: {
        color: 'rgba(255,255,255,0.3)',
        fontSize: 12,
        fontWeight: '600',
        textAlign: 'center',
    }
});
